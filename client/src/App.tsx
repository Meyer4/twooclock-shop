import { Route, Switch } from "wouter";
import AdminProtected from "./components/AdminProtected";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Registry from "./pages/Registry";
import Admin from "./pages/Admin";
import CollectionPage from "./pages/CollectionPage";
import ProductPage from "./pages/ProductPage";
import VisitPage from "./pages/VisitPage";
import CartPage from "./pages/CartPage";
import SearchPage from "./pages/SearchPage";
import PolicyPage from "./pages/PolicyPage";

// Public shop routes, the admin sign-in, the separate admin sign-up site, and
// one guarded admin portal.
//
//   /login     — admin sign-in. Authenticates against `admin_registry` only.
//   /registry  — the SEPARATE admin sign-up site. Gated by the owner secrets;
//                the only place an admin account can be created.
//   /admin     — the portal. Guarded here for UX, and re-checked server-side on
//                every procedure, so the guard is not the security boundary.
export default function App() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/watches">{() => <CollectionPage collection="watch" />}</Route>
      <Route path="/sneakers">{() => <CollectionPage collection="shoe" />}</Route>
      <Route path="/accessories">{() => <CollectionPage collection="accessory" />}</Route>
      <Route path="/product/:slug" component={ProductPage} />
      <Route path="/visit" component={VisitPage} />
      <Route path="/cart" component={CartPage} />
      <Route path="/search" component={SearchPage} />
      <Route path="/policy/:slug" component={PolicyPage} />
      <Route path="/login" component={Login} />
      <Route path="/registry" component={Registry} />
      <Route path="/admin">
        <AdminProtected>
          <Admin />
        </AdminProtected>
      </Route>
      <Route>
        {() => (
          <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="eyebrow">404</p>
            <h1 className="font-display text-4xl text-foreground">Page not found</h1>
            <a href="/" className="text-sm text-brass hover:underline">
              Back to the shop
            </a>
          </div>
        )}
      </Route>
    </Switch>
  );
}
