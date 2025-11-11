import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function Profile() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: me, isLoading, isError } = useQuery({
    queryKey: ["auth","me"],
    queryFn: async () => (await api.get("/auth/me")).data as { id: number; email: string; name?: string|null; phone?: string|null; address?: string|null; role?: string|null },
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("");
  const [address, setAddress] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (me) {
      setName(me.name ?? "");
      setEmail(me.email ?? "");
      setPhone(me.phone ?? "");
      setRole(me.role ?? "Admin");
      setAddress(me.address ?? "");
    }
  }, [me]);

  const updateProfile = useMutation({
    mutationFn: async () => (await api.patch("/auth/me", { name, phone, address })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["auth","me"] });
      toast({ title: t("pages.profile.title"), description: t("actions.updateProfile") });
    },
    onError: (e: any) => {
      toast({ title: t("pages.profile.title"), description: String(e?.response?.data?.error ?? e), variant: "destructive" });
    },
  });

  const changePassword = useMutation({
    mutationFn: async () => (await api.patch("/auth/me/password", { currentPassword, newPassword })).data,
    onSuccess: () => {
      toast({ title: t("pages.profile.security"), description: t("actions.changePassword") });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (e: any) => {
      toast({ title: t("pages.profile.security"), description: String(e?.response?.data?.error ?? e), variant: "destructive" });
    },
  });

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-up">
        <div>
          <h2 className="text-3xl font-bold">{t("pages.profile.title")}</h2>
          <p className="text-muted-foreground">{t("pages.profile.subtitle")}</p>
        </div>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>{t("pages.profile.accountInfo")}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading && <div className="text-sm text-muted-foreground">Loading...</div>}
            {isError && <div className="text-sm text-destructive">Failed to load profile</div>}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">{t("profile.fields.name")}</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t("profile.fields.email")}</Label>
                <Input id="email" type="email" value={email} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">{t("profile.fields.phone")}</Label>
                <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">{t("profile.fields.role")}</Label>
                <Input id="role" value={role} disabled />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="address">{t("profile.fields.address")}</Label>
                <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end mt-6">
              <Button onClick={() => updateProfile.mutate()} disabled={updateProfile.isPending}>
                {t("actions.updateProfile")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>{t("pages.profile.security")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="current">{t("profile.fields.currentPassword")}</Label>
                <Input id="current" type="password" placeholder="••••••••" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new">{t("profile.fields.newPassword")}</Label>
                <Input id="new" type="password" placeholder="••••••••" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">{t("profile.fields.confirmPassword")}</Label>
                <Input id="confirm" type="password" placeholder="••••••••" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end mt-6">
              <Button
                variant="secondary"
                disabled={!newPassword || newPassword !== confirmPassword || changePassword.isPending}
                onClick={() => changePassword.mutate()}
              >
                {changePassword.isPending ? "..." : t("actions.changePassword")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
