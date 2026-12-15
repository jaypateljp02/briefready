// Footer on the freelancer screens: how it works, privacy, and the source code.
export default function Footer() {
  return (
    <footer className="mx-auto max-w-6xl border-t border-slate-200 px-4 py-6 text-sm text-slate-600">
      <p>
        <span className="font-semibold text-slate-800">How it works:</span> the AI suggests, our verifier checks every point
        against your exact words.
        <br />
        Nothing is marked Confirmed unless the client&rsquo;s own words prove it.
      </p>
      <p className="mt-2">
        Privacy: requests are not stored. Client links keep only the questions and answers, and are deleted automatically
        after 7 days.
      </p>
      <p className="mt-2">
        <a href="https://github.com/jaypateljp02/briefready" target="_blank" rel="noopener noreferrer" className="font-medium text-slate-800 underline hover:text-slate-950">
          Source code on GitHub
        </a>
        <span className="text-slate-500"> · Team VanMitra · built with AI assistance (see README)</span>
      </p>
    </footer>
  );
}
