import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase';
import { clerkClient } from '@clerk/nextjs/server';
import { refreshAccepts } from '@/lib/company-billing';

export async function POST(request: Request) {
  const body = await request.text();
  const sig = request.headers.get('stripe-signature');

  if (!sig) {
    return NextResponse.json({ error: 'Missing stripe-signature' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      sig,
      process.env.STRIPE_SUBSCRIPTION_WEBHOOK_SECRET!,
    );
  } catch (err) {
    console.error('[subscription-webhook] signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const admin = createAdminClient();

  try {
    switch (event.type) {
      case 'customer.subscription.created': {
        const sub = event.data.object as Stripe.Subscription;
        const companyId = sub.metadata.company_id;
        const clerkUserId = sub.metadata.clerk_user_id;

        if (!companyId || !clerkUserId) {
          console.error('[subscription-webhook] metadata missing on subscription', sub.id);
          break;
        }

        // 同じ通知が2回届いても、1件だけにする(23505=登録済み)
        const { error: dbErr } = await admin.from('company_plans').insert({
          company_id: companyId,
          stripe_subscription_id: sub.id,
          plan_type: 'monthly',
          status: 'active',
        });
        // 記録できなければ失敗を返し、Stripeにもう一度送ってもらう
        if (dbErr && dbErr.code !== '23505') throw new Error(`company_plans insert: ${dbErr.message}`);
        await refreshAccepts(companyId);

        const clerk = await clerkClient();
        await clerk.users.updateUserMetadata(clerkUserId, {
          publicMetadata: { company_plan: 'paid' },
        });
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const clerkUserId = sub.metadata.clerk_user_id;

        const { error: dbErr } = await admin
          .from('company_plans')
          .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
          .eq('stripe_subscription_id', sub.id);
        if (dbErr) throw new Error(`company_plans cancel: ${dbErr.message}`);
        if (sub.metadata.company_id) await refreshAccepts(sub.metadata.company_id);

        if (clerkUserId) {
          const clerk = await clerkClient();
          await clerk.users.updateUserMetadata(clerkUserId, {
            publicMetadata: { company_plan: 'cancelled' },
          });
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const subRef = invoice.parent?.subscription_details?.subscription;
        const subscriptionId = subRef
          ? typeof subRef === 'string'
            ? subRef
            : (subRef as Stripe.Subscription).id
          : null;

        if (subscriptionId) {
          const { data: rows, error: dbErr } = await admin
            .from('company_plans')
            .update({ status: 'past_due' })
            .eq('stripe_subscription_id', subscriptionId)
            .eq('status', 'active')
            .select('company_id');
          if (dbErr) throw new Error(`company_plans past_due: ${dbErr.message}`);
          for (const row of rows) await refreshAccepts(row.company_id as string);
        }
        break;
      }
    }
  } catch (err) {
    console.error('[subscription-webhook] handler error:', err);
    return NextResponse.json({ error: 'Handler error' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
