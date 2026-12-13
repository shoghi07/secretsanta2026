import Link from "next/link";
import { Card, HiddenStamp, Masthead, PlayOnMount, Postmark, Shell } from "@/components/ui";

export default function NotFound() {
  return (
    <Shell>
      <PlayOnMount name="lost" />
      <Masthead kicker="Undeliverable" title="Return to sender" />
      <Card airmail className="text-center">
        <div className="relative flex items-center justify-center py-3">
          <Postmark size={80} className="absolute left-1/2 top-1/2 -translate-x-[70%] -translate-y-1/2 opacity-60" label="NO SUCH ADDRESS · NORTH POLE ·" />
          <span className="stamp stamp-in relative text-2xl">Address unknown</span>
        </div>
        <p className="mx-auto mt-5 max-w-sm text-[15px] text-ink-soft">
          The elves searched every pigeonhole and this page isn&apos;t in any of them. Either it never existed, or someone&apos;s covering their tracks.
        </p>
        <Link href="/" className="mt-6 inline-flex rounded-md bg-berry px-5 py-3 text-sm font-semibold text-snow hover:bg-berry-deep">
          Back to the sorting office
        </Link>
        <div className="mt-6 flex justify-end">
          <HiddenStamp spot="lost" />
        </div>
      </Card>
    </Shell>
  );
}
