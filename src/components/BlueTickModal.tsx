import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { Check, Clock, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { VERIFICATION_PLANS, formatTimeAgo } from '../lib/mediaData';
import { PaymentMethod, Profile, VerificationReceipt } from '../types';
import { Avatar, VerifiedBadge } from './SharedUI';

interface BlueTickModalProps {
  profile: Profile;
  receipts: VerificationReceipt[];
  onRequestSubmitted: (receipt: VerificationReceipt) => void;
}

export const BlueTickView: React.FC<BlueTickModalProps> = ({
  profile,
  receipts,
  onRequestSubmitted,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<'monthly' | 'annual' | 'creator'>('annual');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [paymentDetail, setPaymentDetail] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedPlan = VERIFICATION_PLANS.find((p) => p.id === selectedPlanId)!;
  const hasPending = receipts.some((r) => r.status === 'pending');

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const refClean = referenceId.trim();
    if (refClean.length < 4) {
      setError('Enter your payment UTR / Transaction ID (minimum 4 characters) so the owner can verify it.');
      return;
    }

    const detailClean = paymentDetail.trim().slice(0, 64);

    setProcessing(true);
    try {
      const durationDays = selectedPlan.durationDays;
      const docRef = await addDoc(collection(db, 'verifications'), {
        userId: profile.uid,
        username: profile.username.slice(0, 40),
        displayName: profile.displayName.slice(0, 64),
        planId: selectedPlan.id,
        planName: selectedPlan.name.slice(0, 60),
        amountInr: selectedPlan.priceInr,
        durationDays,
        expiresAtMs: 0,
        paymentMethod: method,
        paymentDetail: detailClean || method.toUpperCase(),
        referenceId: refClean.slice(0, 64),
        grantedByAdmin: false,
        status: 'pending',
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'verifications'));

      await updateDoc(doc(db, 'users', profile.uid), {
        lastPaymentRef: refClean.slice(0, 80),
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      onRequestSubmitted({
        id: docRef.id,
        userId: profile.uid,
        username: profile.username,
        displayName: profile.displayName,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        amountInr: selectedPlan.priceInr,
        durationDays,
        expiresAtMs: 0,
        paymentMethod: method,
        paymentDetail: detailClean || method.toUpperCase(),
        referenceId: refClean.slice(0, 64),
        grantedByAdmin: false,
        status: 'pending',
      });

      setSuccessMsg(
        `Request submitted (${refClean}). Once the owner verifies your payment, your Blue Tick will turn on automatically.`
      );
      setPaymentDetail('');
      setReferenceId('');
    } catch {
      setError('Could not submit request right now. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-[680px] mx-auto px-4 py-6 pb-24 space-y-6">
      {/* Live preview hero */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <Avatar
          initials={profile.avatarInitials}
          color={profile.avatarColor}
          imageUrl={profile.avatarUrl}
          size="lg"
          storyRing
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="text-lg font-bold text-neutral-950 dark:text-white truncate">
              {profile.username}
            </h1>
            <VerifiedBadge size={19} />
          </div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            {profile.isVerified
              ? `Your Mkgram account is verified (${profile.verifiedPlan} plan).`
              : hasPending
              ? 'Your Blue Tick request is pending owner review.'
              : 'Get the official Mkgram Blue Tick badge next to your name across feed posts, reels, stories, and comments.'}
          </p>
        </div>
      </div>

      {/* Plans */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
          Choose Verification Plan
        </h2>
        <div className="grid gap-3">
          {VERIFICATION_PLANS.map((plan) => {
            const active = selectedPlanId === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedPlanId(plan.id)}
                className={`text-left w-full rounded-2xl border p-4 transition-colors ${
                  active
                    ? 'border-[#0095F6] bg-[#0095F6]/5 dark:bg-[#0095F6]/10'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-neutral-950 dark:text-white">
                        {plan.name}
                      </span>
                      {plan.savings && (
                        <span className="text-[11px] font-semibold text-[#0095F6]">
                          · {plan.savings}
                        </span>
                      )}
                    </div>
                    <ul className="mt-2 space-y-1">
                      {plan.features.map((feat) => (
                        <li
                          key={feat}
                          className="text-xs text-neutral-600 dark:text-neutral-400 flex items-start gap-2"
                        >
                          <Check className="w-3.5 h-3.5 text-[#0095F6] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold text-neutral-950 dark:text-white tabular-nums">
                      ₹{plan.priceInr.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-neutral-500">{plan.cycle}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Secure Owner-Verified Request Form */}
      <form
        onSubmit={handleSubmitRequest}
        className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
            Submit Payment Proof
          </h2>
          <span className="text-xs text-neutral-500 tabular-nums">
            Plan: ₹{selectedPlan.priceInr.toLocaleString('en-IN')}
          </span>
        </div>

        <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
          Blue Tick badges can only be activated after verification by the MKGRAM Owner (no instant fake self-verification). Enter your payment UTR / Transaction ID below to submit your request.
        </p>

        <div className="grid grid-cols-3 gap-2">
          {([
            { id: 'upi' as const, label: 'UPI' },
            { id: 'netbanking' as const, label: 'Bank' },
            { id: 'card' as const, label: 'Card' },
          ]).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMethod(id)}
              className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                method === id
                  ? 'border-[#0095F6] bg-[#0095F6]/10 text-[#0095F6]'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          <input
            type="text"
            maxLength={64}
            value={referenceId}
            onChange={(e) => setReferenceId(e.target.value)}
            placeholder="UPI UTR / Transaction Reference ID (required)"
            className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
          />
          <input
            type="text"
            maxLength={64}
            value={paymentDetail}
            onChange={(e) => setPaymentDetail(e.target.value)}
            placeholder="Your UPI ID or sender name (optional)"
            className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
          />
        </div>

        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#0095F6]" />
          Your account UID: <span className="font-mono">{profile.uid.slice(0, 14)}…</span> (verified securely by Owner)
        </p>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        {successMsg && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">{successMsg}</p>
        )}

        <button
          type="submit"
          disabled={processing}
          className="w-full h-11 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
        >
          {processing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <span>
              Submit Blue Tick Request (₹{selectedPlan.priceInr.toLocaleString('en-IN')})
            </span>
          )}
        </button>
      </form>

      {/* Receipt / Request History */}
      {receipts.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
            Your Requests &amp; Receipts
          </h2>
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            {receipts.map((r) => (
              <div key={r.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white flex items-center gap-1.5 truncate">
                    <span>{r.planName}</span>
                    {r.status === 'pending' && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                        <Clock className="w-3 h-3" /> Pending
                      </span>
                    )}
                    {r.status === 'active' && (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        Approved
                      </span>
                    )}
                    {r.status === 'revoked' && (
                      <span className="text-[10px] font-bold text-red-600 dark:text-red-400">
                        Rejected / Ended
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-500 truncate">
                    Ref: {r.referenceId} · {r.paymentMethod.toUpperCase()} · {formatTimeAgo(r.createdAt?.toDate?.())}
                  </p>
                </div>
                <span className="text-sm font-bold text-neutral-950 dark:text-white tabular-nums shrink-0">
                  ₹{r.amountInr.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
