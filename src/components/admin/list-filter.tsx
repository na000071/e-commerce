import Form from "next/form";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";

/** Search box and status choice above a list. Kept in the web address, so a view can be bookmarked. */
export function ListFilter({
  path,
  search,
  searchLabel,
  status,
  statuses,
}: {
  path: string;
  search: string;
  searchLabel: string;
  status?: string;
  statuses?: Record<string, string>;
}) {
  return (
    <Form action={path} className="mb-8 flex flex-wrap items-end gap-4">
      <div className="w-full max-w-sm">
        <TextField key={search} label={searchLabel} name="search" type="search" defaultValue={search} />
      </div>
      {statuses && (
        <div className="w-full max-w-52">
          <SelectField key={status} label="Status" name="status" defaultValue={status ?? ""}>
            <option value="">All</option>
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
        </div>
      )}
      <Button type="submit" variant="secondary">
        Show
      </Button>
    </Form>
  );
}
