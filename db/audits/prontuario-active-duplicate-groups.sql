/* Match the canonical and legacy aliases used by prontuarioSlotAliases. */
WITH section_types(section) AS (
  VALUES ('anamnese'), ('marcos'), ('medicacao'), ('terapia'), ('exame')
), active_slots AS (
  SELECT event.clinic_id, event.patient_id, 'encounter' AS slot
  FROM live_clinical_events AS event
  WHERE event.status = 'active' AND event.encounter_id = 'encounter'
  UNION ALL
  SELECT event.clinic_id, event.patient_id,
         CASE
           WHEN event.encounter_id GLOB ('nppr-v1-' || kind.section || '-*')
             THEN kind.section || ':' || substr(event.encounter_id, length(kind.section) + 10)
           ELSE event.encounter_id
         END AS slot
  FROM live_clinical_events AS event
  JOIN section_types AS kind
    ON event.encounter_id GLOB ('nppr-v1-' || kind.section || '-*')
    OR event.encounter_id GLOB (kind.section || ':*')
  WHERE event.status = 'active'
), valid_slots AS (
  SELECT clinic_id, patient_id, slot
  FROM active_slots
  WHERE slot = 'encounter'
     OR (
          length(substr(slot, instr(slot, ':') + 1)) BETWEEN 1 AND 100
      AND substr(slot, instr(slot, ':') + 1, 1) GLOB '[A-Za-z0-9]'
      AND substr(slot, instr(slot, ':') + 1) NOT GLOB '*[^A-Za-z0-9_-]*'
     )
)
SELECT count(*) AS duplicate_active_groups
FROM (
  SELECT 1
  FROM valid_slots
  GROUP BY clinic_id, patient_id, slot
  HAVING count(*) > 1
);
