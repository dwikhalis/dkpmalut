import EcologyPage, { type EcologyPageProps } from "../EcologyPage";

export default function MangrovePage(props: EcologyPageProps) {
  return <EcologyPage ecosystem="Mangrove" searchParams={props.searchParams} />;
}
