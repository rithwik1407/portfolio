import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Answer } from "@/components/assistant/answer";

const sources = [{ n: 1, title: "SquadSync: overview", url: "/projects/squadsync", source: "README" }];

it("links known citations and leaves unknown ones as text", () => {
  render(<Answer text={"Approved by a person [1]. Unknown [7]."} sources={sources} />);
  expect(screen.getByRole("link", { name: "Source 1: SquadSync: overview" })).toHaveAttribute("href", "/projects/squadsync");
  expect(screen.getByText(/\[7\]/)).toBeInTheDocument();
});

it("shows lists and never renders HTML from the model", () => {
  const { container } = render(<Answer text={"Features:\n- One\n- Two\n\n<img src=x onerror=alert(1)>"} sources={[]} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(container.querySelector("img")).toBeNull();
});
