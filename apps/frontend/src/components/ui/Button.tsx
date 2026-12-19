import type { ButtonHTMLAttributes } from "react";
import { classNames } from "./class-names";
import styles from "./ui.module.css";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
}

const Button = ({
  variant = "primary",
  type = "button",
  className,
  ...props
}: ButtonProps) => (
  <button
    type={type}
    className={classNames(styles[variant], className)}
    {...props}
  />
);

export default Button;
