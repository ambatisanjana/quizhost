import { AuthForm } from "@/components/AuthForm";
import { signupAction } from "@/app/actions";

export default function SignupPage() {
  return <AuthForm mode="signup" action={signupAction} />;
}
