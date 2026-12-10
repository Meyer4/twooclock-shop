import { Redirect } from "wouter";

// Public sign-up is closed: the only account is the owner's, created through
// the owner-setup form on /login. Anyone landing on /signup is sent there.
export default function Signup() {
  return <Redirect to="/login" />;
}
