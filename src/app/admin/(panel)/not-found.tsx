import { AdminLink } from "@/components/admin/admin-page";

/** Shown beside the admin menu, for example for an order number that does not exist. */
export default function AdminNotFound() {
  return (
    <>
      <h1 className="text-title">That page doesn’t exist</h1>
      <p className="mt-4">
        It may have been deleted. <AdminLink href="/admin">Go to the overview</AdminLink>
      </p>
    </>
  );
}
