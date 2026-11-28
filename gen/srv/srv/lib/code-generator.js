
import cds from "@sap/cds";

const { SELECT } = cds.ql;

export async function nextBusinessCode(
    entityName,
    fieldName,
    prefix
) {
    const records = await SELECT.from(entityName)
        .columns(fieldName);

    let maxNumber = 0;

    for (const record of records) {
        const code = String(record[fieldName] || "");

        const match = code.match(
            new RegExp(`^${prefix}(\\d+)$`, "i")
        );

        if (match) {
            maxNumber = Math.max(
                maxNumber,
                Number(match[1])
            );
        }
    }

    return `${prefix}${String(maxNumber + 1).padStart(6, "0")}`;
}
