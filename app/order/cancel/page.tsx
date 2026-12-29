export const metadata = {
  title: "Checkout canceled",
};

export default function CancelPage() {
  return (
    <div className="center-narrow">
      <p className="eyebrow">Checkout canceled</p>
      <h1>No worries. Nothing was charged.</h1>
      <p>
        Your answers are still on the order form, so you can pick up where you left off.
      </p>
      <p style={{ marginTop: 24 }}>
        <a className="button primary" href="/order">
          Pick up where I left off
        </a>{" "}
        <a className="button secondary" href="/">
          Home
        </a>
      </p>
    </div>
  );
}
