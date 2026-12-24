import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/ui/brand";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="auth">
      <main className="auth__form" id="content">
        <Brand subtitle="Universal Payment Platform" />
        <div className="auth__body">
          <div>
            <h1 className="auth__title">Sign in</h1>
            <p className="auth__lede">Use the account issued to you by a platform administrator.</p>
          </div>
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>
        <p className="auth__foot">There is no public sign-up. Accounts are created by platform administrators.</p>
      </main>
      <aside className="auth__aside" aria-label="About this environment">
        <div className="auth__note">
          <p className="auth__note-title">Operations console for the Melval Labskin pilot.</p>
          <dl className="auth__rules">
            <div>
              <dt>Pilot merchant</dt>
              <dd>Melval Labskin</dd>
            </div>
            <div>
              <dt>Accounts</dt>
              <dd>Issued by administrators</dd>
            </div>
            <div>
              <dt>Sign-in attempts</dt>
              <dd>Rate limited</dd>
            </div>
          </dl>
        </div>
      </aside>
    </div>
  );
}
