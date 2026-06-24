"use client";

import { useMemo } from "react";
import { listPickupScheduleTimeSlots } from "@/lib/pickup/pickupScheduleConstraints";

type PickupScheduleTimeSelectProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
};

export function PickupScheduleTimeSelect({
  id,
  value,
  onChange,
  disabled = false,
  required = false,
  placeholder = "—",
  className,
}: PickupScheduleTimeSelectProps) {
  const slots = useMemo(() => listPickupScheduleTimeSlots(), []);

  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      required={required}
      className={className}
    >
      <option value="">{placeholder}</option>
      {slots.map((slot) => (
        <option key={slot} value={slot}>
          {slot}
        </option>
      ))}
    </select>
  );
}
