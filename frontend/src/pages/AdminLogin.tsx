import adminCardImage from "../assets/t01.jpg";
import { StudentLogin } from "./StudentLogin";

export function AdminLogin() {
  return (
    <StudentLogin
      cardImage={adminCardImage}
      signupPath="/admin/signup"
      signupText="Create Admin Account"
      title="Admin Login"
      subtitle="Sign in to manage papers, purchases, and submissions"
    />
  );
}

