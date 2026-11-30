import Image from "next/image";

export default function ProjectIcon({ id, size, className }: {
  id: string;
  size: number;
  className?: string;
}) {
  return <Image src={`/projects/${id}.png`} alt="" width={size} height={size} className={className} />;
}
