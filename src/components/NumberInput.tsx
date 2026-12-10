import * as React from "react";
import { Input } from "@/components/ui/input";
import { sanitizeNumberInput } from "@/lib/numbers";

type Props = Omit<React.ComponentProps<"input">, "type" | "onChange" | "value"> & {
  value: string;
  onValueChange: (v: string) => void;
  decimal?: boolean;
};

/** Text-based number field: works with mobile keypads and IME (no stray letters, no resets). */
export function NumberInput({ value, onValueChange, decimal = false, ...rest }: Props) {
  const composing = React.useRef(false);
  return (
    <Input
      {...rest}
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      autoComplete="off"
      value={value}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={(e) => {
        composing.current = false;
        onValueChange(sanitizeNumberInput(e.currentTarget.value, decimal));
      }}
      onChange={(e) => onValueChange(composing.current ? e.target.value : sanitizeNumberInput(e.target.value, decimal))}
    />
  );
}
