import { AuthForm } from "@/components/AuthForm";
import { loginAction } from "@/app/actions";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/auth";

export default function LoginPage() {
  return <AuthForm mode="login" action={loginAction} demo={{ email: DEMO_EMAIL, password: DEMO_PASSWORD }} />;
}
