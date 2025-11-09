# Stripe Token Purchase Debugging Guide

## Issue
Tokens are not being added to the user's balance after purchasing through Stripe.

## How the Payment Flow Works

1. **User clicks Purchase button** → `handlePurchase()` is called
2. **Creates checkout session** → POST to `/create-checkout-session`
3. **Redirects to Stripe** → User completes payment on Stripe's hosted page
4. **Stripe redirects back** → URL includes `?payment=success&session_id=XXXXXX`
5. **Frontend verifies payment** → `checkPaymentStatus()` calls `/verify-payment`
6. **Backend adds tokens** → Server verifies with Stripe API and credits tokens
7. **UI updates** → Token balance is updated in the UI

## Common Issues and Solutions

### 1. Payment Succeeds but Tokens Not Added

**Check the browser console logs:**
```
- "Payment success detected, verifying session: XXXXX"
- "Verify payment response status: 200"
- "Verify payment data: {success: true, ...}"
```

**Check the server logs:**
```
- "========== VERIFY PAYMENT REQUEST =========="
- "Retrieved Stripe session: ..."
- "Successfully added X tokens to user Y"
```

**If you don't see these logs:**
- The redirect URL might not be correct
- The payment parameter is missing from URL
- The checkPaymentStatus() function isn't being called

### 2. Stripe Checkout Not Opening

**Check console for errors:**
- "No checkout URL received"
- "Stripe not configured"

**Solution:**
- Ensure `STRIPE_SECRET_KEY` is set in Supabase environment variables
- Check that the API endpoint is being called correctly

### 3. Test Mode Card Numbers

When testing, use these Stripe test cards:
- **Success:** `4242 4242 4242 4242`
- **Decline:** `4000 0000 0000 0002`
- **Requires Auth:** `4000 0025 0000 3155`

Use any future expiry date and any 3-digit CVC.

### 4. Environment Variables Required

In Supabase Dashboard → Edge Functions → Environment Variables:

```
STRIPE_SECRET_KEY=sk_test_... (or sk_live_... for production)
STRIPE_WEBHOOK_SECRET=whsec_... (optional, for webhook handler)
OPENAI_API_KEY=sk-... (for AI features)
```

### 5. Webhook Configuration (Optional but Recommended)

For production, set up a Stripe webhook:

1. Go to Stripe Dashboard → Developers → Webhooks
2. Add endpoint: `https://YOUR_PROJECT.supabase.co/functions/v1/make-server-75d54f75/stripe-webhook`
3. Select event: `checkout.session.completed`
4. Copy the webhook secret and add to environment variables

**Note:** The app works without webhooks using the verify-payment endpoint, but webhooks provide a backup in case the user closes the browser before returning.

### 6. Testing Steps

1. **Create a test purchase:**
   - Click on any token package
   - Use test card: `4242 4242 4242 4242`
   - Complete the checkout

2. **Check browser console:**
   - Open DevTools (F12)
   - Look for payment-related logs
   - Check for any error messages

3. **Check Supabase logs:**
   - Go to Supabase Dashboard → Edge Functions → Logs
   - Look for verify-payment or stripe-webhook entries
   - Check for any errors

4. **Verify token balance:**
   - The balance should update automatically
   - If not, refresh the page
   - Check the profile endpoint directly

### 7. Manual Verification

If tokens weren't added but payment succeeded:

1. Get the Stripe session ID from Stripe Dashboard
2. Call the verify-payment endpoint manually with the session ID
3. Check if tokens are added

### 8. Check Database State

Tokens are stored in KV store under key `user:USER_ID`:

```javascript
// In Edge Function or logs, check:
const profile = await kv.get(`user:USER_ID`);
console.log('Current tokens:', profile.tokens);
```

### 9. Double-Crediting Prevention

The system prevents double-crediting by storing payment records:
- Key: `payment:SESSION_ID`
- If this exists, tokens were already added

To reset (for testing only):
```javascript
await kv.del(`payment:SESSION_ID`);
```

### 10. Frontend Not Detecting Success

If redirected back but nothing happens:

**Check:**
1. Is `checkPaymentStatus()` called in `useEffect`?
2. Are URL parameters present? Check `window.location.search`
3. Is the session valid? Check `session.access_token`

**Force a manual check in console:**
```javascript
const urlParams = new URLSearchParams(window.location.search);
console.log('Payment status:', urlParams.get('payment'));
console.log('Session ID:', urlParams.get('session_id'));
```

## Quick Fix Checklist

- [ ] STRIPE_SECRET_KEY is set in environment variables
- [ ] User completes payment with test card
- [ ] Browser console shows "Payment success detected"
- [ ] Server logs show "VERIFY PAYMENT REQUEST"
- [ ] Server logs show "Successfully added X tokens"
- [ ] Frontend receives success response
- [ ] Token balance updates in UI
- [ ] Page refreshes after payment if needed

## Still Not Working?

1. **Check Stripe Dashboard:**
   - Go to Payments tab
   - Find the payment
   - Check if it's marked as "Succeeded"
   - Copy the session ID

2. **Test verify-payment directly:**
   ```bash
   curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/make-server-75d54f75/verify-payment \
     -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"sessionId": "SESSION_ID_FROM_STRIPE"}'
   ```

3. **Check for errors in Supabase logs**
4. **Verify the user profile exists in KV store**
5. **Check if payment record already exists (double-credit prevention)**

## Contact Support

If issue persists, provide:
- Stripe session ID
- User ID
- Browser console logs
- Server logs from Supabase
- Timestamp of attempted purchase
