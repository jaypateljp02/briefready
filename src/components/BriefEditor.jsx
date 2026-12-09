export default function BriefEditor({ fields, onChange }) {
  return (
    <div className="space-y-3">
      {fields.map((field) => {
        const isPlaceholder = field.value === "To be confirmed";
        return (
          <label key={field.id} className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{field.label}</span>
            <input
              type="text"
              value={field.value}
              onChange={(e) => onChange(field.id, e.target.value)}
              className={`w-full rounded-md border px-3 py-2 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 ${
                isPlaceholder ? "border-amber-400 bg-amber-50" : "border-slate-300"
              }`}
            />
          </label>
        );
      })}
    </div>
  );
}
