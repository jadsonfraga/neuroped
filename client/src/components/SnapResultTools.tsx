import { ClinicalReport } from "@/components/ClinicalReport";
import { SaveToPatient } from "@/components/SaveToPatient";

interface SnapResultToolsProps {
  items: { question: string; answer: string }[];
}

export default function SnapResultTools({ items }: SnapResultToolsProps) {
  return (
    <>
      <ClinicalReport
        scaleName="SNAP-IV"
        scaleFullName="Swanson, Nolan and Pelham Questionnaire"
        items={items}
        patientAge="6-18 anos"
      />
      <SaveToPatient scaleName="SNAP-IV" responses={items} patientAge="6-18 anos" />
    </>
  );
}
