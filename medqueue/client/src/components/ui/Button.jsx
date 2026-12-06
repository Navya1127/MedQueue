const variants = {
  primary: 'bg-primary text-white shadow-soft hover:bg-blue-700',
  secondary: 'bg-white text-navy border border-slate-200 hover:bg-slate-50',
  ghost: 'bg-transparent text-primary hover:bg-blue-50',
};

export default function Button({ children, variant = 'primary', className = '', ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary/40 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
