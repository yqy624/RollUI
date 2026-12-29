import React, { useState } from "react";
import { Header, Card, Button, Badge, Input } from "./ui";

interface Member {
  name: string;
  email: string;
}
type Props = { item: Member };

export default function Team({ item }: Props) {
  const [email, setEmail] = useState<string>("");
  const invite = (event: React.FormEvent) => {
    event.preventDefault();
    throw new Error("Do not run");
  };
  return (
    <>
      <main className="max-w-6xl mx-auto px-6 py-8">
        <Header className="flex items-center justify-between flex-wrap gap-4">
          <strong className="text-2xl font-bold">Forma Studio</strong>
          <Button
            className="rounded-lg bg-indigo-600 text-white px-5 py-3"
            onClick={() => {
              setEmail(item.email);
            }}
          >
            Create project
          </Button>
        </Header>
        {/* Internal notes should never appear */}
        <section className="my-8">
          <h1 className="text-4xl font-bold">Team workspace</h1>
          <p className="text-gray-600 mt-2">
            Project activity and member access for your design team.
          </p>
        </section>
        <section className="grid md:grid-cols-3 gap-4 mb-6">
          <Card className="bg-white rounded-xl border p-6">
            <Badge className="bg-indigo-100 text-indigo-700 rounded-full px-3 py-1 text-sm">
              Projects
            </Badge>
            <h2 className="text-3xl mt-4 mb-2">24 active</h2>
            <p>6 due this month</p>
          </Card>
          <Card className="bg-white rounded-xl border p-6">
            <Badge className="bg-emerald-100 text-emerald-700 rounded-full px-3 py-1 text-sm">
              Members
            </Badge>
            <h2 className="text-3xl mt-4 mb-2">16 editors</h2>
            <p>3 pending invitations</p>
          </Card>
          <Card className="bg-white rounded-xl border p-6">
            <Badge className="bg-amber-100 text-amber-700 rounded-full px-3 py-1 text-sm">
              Storage
            </Badge>
            <h2 className="text-3xl mt-4 mb-2">64 GB</h2>
            <p>36 GB available</p>
          </Card>
        </section>
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="border rounded-xl p-6">
            <h2 className="text-2xl">Invite a teammate</h2>
            <form
              className="grid gap-3"
              onSubmit={invite}
              style={{ maxWidth: 480, paddingTop: "16px", lineHeight: 1.5 }}
            >
              <label htmlFor="email">Email address</label>
              <Input
                id="email"
                name="email"
                type="email"
                className="w-full border rounded-lg p-3"
                placeholder="teammate@studio.design"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                name="accessLevel"
                placeholder="Role"
                className="border rounded-lg p-3"
              />
              <Button
                type="submit"
                className="w-full p-3 rounded-lg text-white bg-indigo-600"
              >
                Send invitation
              </Button>
            </form>
          </Card>
          <Card className="border rounded-xl p-6">
            <h2 className="text-2xl mb-4">Recent updates</h2>
            <p className="py-3 border-b">
              Brand guidelines shared with <strong>{item.name}</strong>
            </p>
            <p className="py-3 border-b">Spring campaign moved to review</p>
            <p className="py-3">Design library published</p>
          </Card>
        </div>
      </main>
    </>
  );
}
