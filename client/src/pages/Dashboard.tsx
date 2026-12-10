import { Redirect } from "wouter";

// The admin area lives at /admin. This keeps the old /dashboard path working
// for anyone with a bookmark.
export default function Dashboard() {
  return <Redirect to="/admin" />;
}
