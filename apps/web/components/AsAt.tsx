/**
 * The "as at" stamp. Appears wherever the product states a statutory figure
 * or a deadline, so a customer can always answer "is this current?" without
 * asking us. It is the visible surface of the RegWatch pipeline, and it
 * should appear often enough to become part of the product's character.
 */
export function AsAt({ version, verifiedOn, sourceUrl }: {
  version: string; verifiedOn: string; sourceUrl?: string;
}) {
  return (
    <p className="asat">
      Rules {version} · verified {verifiedOn}
      {sourceUrl ? (
        <>
          {" · "}
          <a href={sourceUrl} className="underline" target="_blank" rel="noreferrer noopener">source ↗</a>
        </>
      ) : null}
    </p>
  );
}
