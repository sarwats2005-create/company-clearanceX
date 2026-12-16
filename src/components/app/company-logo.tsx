import { LogoMark } from "@/components/app/logo";
import { cx } from "@/utils/cx";

/**
 * The owner's company logo on printed papers (receipts, statements, container sheets): the picture uploaded in
 * Settings → معلومات الشركة, or the app's mark until one is uploaded (owner, 2026-12-05).
 */
export function CompanyLogo({
    logo,
    name,
    className,
    onDark = false,
    imageClassName,
}: {
    logo: string | null | undefined;
    name: string;
    className?: string;
    onDark?: boolean;
    imageClassName?: string;
}) {
    if (!logo) return <LogoMark className={className} onDark={onDark} />;
    return (
        // A data: URL from the owner's own upload; next/image adds nothing for it.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt={`شعار ${name}`} className={cx("object-contain", className, imageClassName)} />
    );
}
