// @ts-nocheck
/** Stand-in for next/image in the Nyx UI demos: a plain <img>. */
export default function Image({ src, alt = "", fill, priority, unoptimized, ...props }: any) {
  const source = typeof src === "string" ? src : src?.src;
  return <img src={source} alt={alt} loading={priority ? "eager" : "lazy"} {...(fill ? { style: { position: "absolute", inset: 0, width: "100%", height: "100%", ...(props.style || {}) } } : {})} {...props} />;
}
