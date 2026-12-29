import { Suspense } from "react";
import OrderForm from "./OrderForm";

export const metadata = {
  title: "Start your custom book",
};

export default function OrderPage() {
  return (
    <section className="section form-section">
      <h1 className="sr-only">Make their book</h1>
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
