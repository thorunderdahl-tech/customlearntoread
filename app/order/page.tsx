import { Suspense } from "react";
import OrderForm from "./OrderForm";

export const metadata = {
  title: "Start your custom book",
};

export default function OrderPage() {
  return (
    <section className="section form-section">
      <div className="section-heading">
        <h2>Make their book</h2>
        <p>Two quick steps, then payment. No photo needed: you can describe your child instead.</p>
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
