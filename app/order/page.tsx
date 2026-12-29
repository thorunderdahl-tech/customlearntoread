import { Suspense } from "react";
import OrderForm from "./OrderForm";

export const metadata = {
  title: "Start your custom book",
};

export default function OrderPage() {
  return (
    <section className="section form-section">
      <div className="section-heading">
        <h2 className="painted">Make their <em>book</em></h2>
        <p>Three quick steps, and you can skip the last one.</p>
      </div>
      <Suspense
        fallback={
          <div className="form-loading">
            <span className="spinner" aria-hidden="true" />
            Loading your order form&hellip;
          </div>
        }
      >
        <OrderForm />
      </Suspense>
    </section>
  );
}
