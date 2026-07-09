import { BlindFlowBrand } from "@/components/brand/BlindFlowBrand";

type KioskBrandProps = {
  subtitle?: string | null;
  className?: string;
};

export function KioskBrand({ subtitle, className = "" }: KioskBrandProps) {
  return (
    <BlindFlowBrand
      subtitle={subtitle ?? "Kiosk"}
      className={className}
    />
  );
}
