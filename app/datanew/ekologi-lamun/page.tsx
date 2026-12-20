import EcologyPage, { type EcologyPageProps } from "../EcologyPage";

export default function LamunPage(props: EcologyPageProps) {
  return <EcologyPage ecosystem="Lamun" searchParams={props.searchParams} />;
}
