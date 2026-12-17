import type { SVGProps } from "react";

/**
 * Provisional line-art rose mark, drawn to echo the rose on the owner's
 * existing flyer. Replace this component (and public/logos/*) when an
 * official logo file is supplied. Inherits `currentColor`.
 */
export function RoseMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 64 72"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {/* bloom */}
      <path d="M32 6c-9 0-17 6.5-17 15.5S22.5 38 32 38s17-7.5 17-16.5S41 6 32 6Z" />
      <path d="M21 14c3.5-3 7.5-4.200 11-4.200 5.5 0 10.5 3.200 12 8" />
      <path d="M19.5 24c1.5 5.5 6.5 9.300 12.5 9.300 6.800 0 12-4.800 12.5-11" />
      <path d="M26 15.5c2-1.700 4-2.300 6.200-2.300 4 0 7.300 2.800 7.300 6.600 0 3.900-3.200 6.700-7 6.700-3.400 0-6-2.400-6-5.5 0-2.700 2.100-4.700 4.700-4.700 2.100 0 3.700 1.5 3.700 3.400" />
      <path d="M15.5 18.5c-2.5 3.5-2.300 8.5 1.5 12.5M48.5 18.5c2.5 3.5 2.300 8.5-1.5 12.5" />
      {/* stem */}
      <path d="M32 38c0 9-1 18-5 28" />
      {/* leaves */}
      <path d="M30.5 49c-6.5-3.5-13-2.5-17.5 1.5 6 3.5 12.5 3.200 17.5-1.5Z" />
      <path d="M13 50.5c5.5-.5 11.5-.9 17.5-1.5" />
      <path d="M30 56c5-5.5 11.5-6.5 17.5-3.5-4.5 5-11 6.5-17.5 3.5Z" />
      <path d="M47.5 52.5c-5.5 1-11.5 2.200-17.5 3.5" />
    </svg>
  );
}
