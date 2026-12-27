import type { ReactNode } from "react";
import ui from "../ui/ui.module.css";

interface SelectFieldProps {
  id: string;
  name: string;
  label: ReactNode;
  value: string | number;
  options: readonly {
    value: string | number;
    label: string;
    disabled?: boolean;
  }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

const SelectField = ({
  id,
  label,
  options,
  onChange,
  ...select
}: SelectFieldProps) => (
  <label className={ui.field} htmlFor={id}>
    <span>{label}</span>
    <select
      {...select}
      id={id}
      className={ui.control}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
          disabled={option.disabled}
        >
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

export default SelectField;
