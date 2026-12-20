import React from "react";

interface Props {
  size: string;
  color: string;
}

export default function SpinnerLoading({ size, color }: Props) {
  return size === "sm" ? (
    <span className="flex justify-center items-center h-full w-full">
      <span
        className={`h-5 w-5 border-4 ${color === "current" ? "border-current" : `border-${color}`} border-t-transparent rounded-full animate-spin`}
      />
    </span>
  ) : null;
}
