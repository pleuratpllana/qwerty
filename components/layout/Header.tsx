import Link from "next/link";
import AccountControl from "@/components/auth/AccountControl";
import BrandMark from "@/components/ui/BrandMark";

export default function Header({ onRegister }: { onRegister: () => void }) {
  return (
    <header className="site-header">
      <Link
        href="/"
        className="brand-link"
        aria-label="Qwerty home"
      >
        <BrandMark />
        Qwerty
      </Link>
      <AccountControl onRegister={onRegister} />
    </header>
  );
}
