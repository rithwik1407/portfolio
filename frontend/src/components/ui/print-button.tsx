"use client";

import { Button } from "./button";

export function PrintButton() {
  return <Button className="no-print" onClick={() => print()}>Print or save as PDF</Button>;
}
