const steps = ['Date & time', 'Review', 'Confirmed'];

export default function BookingStepper({ activeStep }) {
  return (
    <ol aria-label="Booking progress" className="mb-8 grid grid-cols-3">
      {steps.map((step, index) => {
        const number = index + 1;
        const active = number === activeStep;
        const complete = number < activeStep;
        return (
          <li key={step} className="relative text-center">
            {index < steps.length - 1 && <span aria-hidden="true" className={`absolute left-1/2 top-4 h-px w-full ${complete ? 'bg-teal-700' : 'bg-slate-200'}`} />}
            <span className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${active || complete ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-500'}`}>{complete ? '✓' : number}</span>
            <span className={`mt-2 block text-xs font-semibold sm:text-sm ${active ? 'text-teal-900' : 'text-slate-500'}`}>{step}</span>
          </li>
        );
      })}
    </ol>
  );
}
