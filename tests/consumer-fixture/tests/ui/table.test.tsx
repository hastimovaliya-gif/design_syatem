import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

describe("Table consumer contract", () => {
  it("preserves table semantics for headers, rows and cells", () => {
    render(
      <Table>
        <TableCaption>Team members</TableCaption>
        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Role</TableHead></TableRow></TableHeader>
        <TableBody><TableRow><TableCell>Alex</TableCell><TableCell>Admin</TableCell></TableRow></TableBody>
      </Table>
    );
    expect(screen.getByRole("table", { name: "Team members" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "Admin" })).toBeTruthy();
  });
});
