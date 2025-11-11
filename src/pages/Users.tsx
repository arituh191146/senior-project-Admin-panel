import { useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Edit, Trash2, Ban, Eye } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";

type ApiUser = {
  id: number;
  email: string;
  name: string | null;
  createdAt: string;
  phone?: string | null;
  status?: string | null;
  trips?: number | null;
  address?: string | null;
  role?: string | null;
};
type AnyUser = {
  id: number;
  name: string;
  email: string;
  phone: string;
  status: "active" | "suspended";
  trips: number;
  address?: string;
  role?: "user" | "driver" | "admin";
};

export default function Users() {
  const [searchTerm, setSearchTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AnyUser | null>(null);
  const [edit, setEdit] = useState<AnyUser | null>(null);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const { toast } = useToast();
  const { t } = useTranslation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"suspend" | "delete" | null>(null);
  const [pendingUser, setPendingUser] = useState<AnyUser | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<ApiUser[]>({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await api.get<ApiUser[]>("/users");
      return res.data;
    },
  });

  const users: AnyUser[] = (data ?? []).map((u) => ({
    id: u.id,
    name: u.name ?? "-",
    email: u.email,
    phone: u.phone ?? "-",
    status: (u.status as AnyUser["status"]) ?? "active",
    trips: typeof u.trips === "number" ? u.trips : 0,
    role: (u.role as AnyUser["role"]) ?? "user",
    address: u.address ?? undefined,
  }));

  const createUser = useMutation({
    mutationFn: async (payload: { email: string; name?: string }) => {
      const res = await api.post("/users", payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setNewEmail("");
      setNewName("");
      toast({ title: t("pages.users.toasts.created") });
    },
    onError: (e: any) => {
      toast({ title: t("pages.users.toasts.createFailed"), description: e?.response?.data?.error ?? String(e), variant: "destructive" });
    },
  });

  const filteredUsers = users.filter(
    (user) =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold">{t("pages.users.title")}</h2>
          <p className="text-muted-foreground">{t("pages.users.subtitle")}</p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t("pages.users.allUsers")}</CardTitle>
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t("pages.users.searchPlaceholder")}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading && <div className="text-sm text-muted-foreground">{t("pages.users.loading")}</div>}
            {isError && <div className="text-sm text-destructive">{t("pages.users.loadError")}</div>}

            <div className="mb-4 grid grid-cols-1 md:grid-cols-3 gap-2">
              <Input placeholder={t("pages.users.form.namePlaceholder")} value={newName} onChange={(e) => setNewName(e.target.value)} />
              <Input type="email" placeholder={t("pages.users.form.emailPlaceholder")} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              <Button
                onClick={() => createUser.mutate({ email: newEmail, name: newName || undefined })}
                disabled={!newEmail || createUser.isPending}
              >
                {createUser.isPending ? t("pages.users.form.creating") : t("pages.users.form.addUser")}
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("pages.users.table.name")}</TableHead>
                  <TableHead>{t("pages.users.table.email")}</TableHead>
                  <TableHead>{t("pages.users.table.phone")}</TableHead>
                  <TableHead>{t("pages.users.table.trips")}</TableHead>
                  <TableHead>{t("pages.users.table.status")}</TableHead>
                  <TableHead className="text-right">{t("pages.users.table.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phone}</TableCell>
                    <TableCell>{user.trips}</TableCell>
                    <TableCell>
                      <Badge variant={user.status === "active" ? "success" : "destructive"}>
                        {t(`pages.users.status.${user.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setSelected(user);
                            setEdit(null);
                            setMode("view");
                            setOpen(true);
                          }}
                          aria-label={t("pages.users.actions.view")}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setSelected(user);
                            setEdit({ ...user });
                            setMode("edit");
                            setOpen(true);
                          }}
                          aria-label={t("pages.users.actions.edit")}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setPendingUser(user);
                            setConfirmAction("suspend");
                            setConfirmOpen(true);
                          }}
                          aria-label={t("pages.users.actions.suspend")}
                        >
                          <Ban className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setPendingUser(user);
                            setConfirmAction("delete");
                            setConfirmOpen(true);
                          }}
                          aria-label={t("pages.users.actions.delete")}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setSelected(null); setEdit(null); setMode("view"); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{mode === "edit" ? t("pages.users.dialog.editTitle") : t("pages.users.dialog.viewTitle")}</DialogTitle>
              <DialogDescription>{selected?.email}</DialogDescription>
            </DialogHeader>
            {mode === "edit" && edit && (
              <div className="grid gap-4 text-sm">
                <div className="grid gap-2">
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.name")}</div>
                  <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.email")}</div>
                  <Input type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.phone")}</div>
                  <Input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <div className="text-muted-foreground">{t("pages.users.dialog.fields.status")}</div>
                    <Select value={edit.status} onValueChange={(v) => setEdit({ ...edit, status: v as AnyUser["status"] })}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("pages.users.dialog.fields.status")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">{t("pages.users.status.active")}</SelectItem>
                        <SelectItem value="suspended">{t("pages.users.status.suspended")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <div className="text-muted-foreground">{t("pages.users.dialog.fields.role")}</div>
                    <Select value={edit.role ?? "user"} onValueChange={(v) => setEdit({ ...edit, role: v as AnyUser["role"] })}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("pages.users.dialog.fields.role")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">{t("pages.users.roles.user")}</SelectItem>
                        <SelectItem value="driver">{t("pages.users.roles.driver")}</SelectItem>
                        <SelectItem value="admin">{t("pages.users.roles.admin")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-2">
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.address")}</div>
                  <Input value={edit.address ?? ""} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.trips")}</div>
                  <Input type="number" value={String(edit.trips)} onChange={(e) => setEdit({ ...edit, trips: Number(e.target.value || 0) })} />
                </div>
              </div>
            )}
            {mode === "view" && selected && (
              <div className="grid gap-3 text-sm">
                <div>
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.name")}</div>
                  <div className="font-medium">{selected.name}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.email")}</div>
                  <div className="font-medium">{selected.email}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.phone")}</div>
                  <div className="font-medium">{selected.phone}</div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-muted-foreground">{t("pages.users.dialog.fields.status")}</div>
                    <Badge variant={selected.status === "active" ? "success" : "destructive"}>{t(`pages.users.status.${selected.status}`)}</Badge>
                  </div>
                  <div>
                    <div className="text-muted-foreground">{t("pages.users.dialog.fields.role")}</div>
                    <div className="font-medium">{t(`pages.users.roles.${selected.role ?? "user"}`)}</div>
                  </div>
                </div>
                {selected.address && (
                  <div>
                    <div className="text-muted-foreground">{t("pages.users.dialog.fields.address")}</div>
                    <div className="font-medium">{selected.address}</div>
                  </div>
                )}
                <div>
                  <div className="text-muted-foreground">{t("pages.users.dialog.fields.trips")}</div>
                  <div className="font-medium">{selected.trips}</div>
                </div>
              </div>
            )}
            <DialogFooter>
              <div className="flex w-full justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>{t("pages.users.dialog.close")}</Button>
                {mode === "edit" && (
                  <Button
                    onClick={() => {
                      if (!edit) return;
                      setSelected(edit);
                      setOpen(false);
                      toast({ title: t("pages.users.dialog.savedToast"), description: edit.name });
                    }}
                  >
                    {t("pages.users.dialog.save")}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={confirmOpen} onOpenChange={(o) => { setConfirmOpen(o); if (!o) { setPendingUser(null); setConfirmAction(null); } }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirmAction === "delete" ? t("pages.users.confirm.deleteTitle") : t("pages.users.confirm.suspendTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pendingUser
                  ? confirmAction === "delete"
                    ? t("pages.users.confirm.deleteDesc", { name: pendingUser.name })
                    : t("pages.users.confirm.suspendDesc", { name: pendingUser.name })
                  : null}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setConfirmOpen(false)}>{t("pages.users.confirm.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  if (!pendingUser || !confirmAction) return;
                  try {
                    if (confirmAction === "suspend") {
                      const next = pendingUser.status === "active" ? "suspended" : "active";
                      await api.patch(`/users/${pendingUser.id}/status`, { status: next });
                      toast({ title: t("pages.users.dialog.suspendToast"), description: `${pendingUser.name}` });
                    } else if (confirmAction === "delete") {
                      await api.delete(`/users/${pendingUser.id}`);
                      toast({ title: t("pages.users.dialog.deleteToast"), description: `${pendingUser.name}`, variant: "destructive" });
                    }
                    queryClient.invalidateQueries({ queryKey: ["users"] });
                  } catch (e: any) {
                    toast({ title: t("pages.users.toasts.actionFailed"), description: e?.response?.data?.error ?? String(e), variant: "destructive" });
                  } finally {
                    setConfirmOpen(false);
                    setPendingUser(null);
                    setConfirmAction(null);
                  }
                }}
              >
                {t("pages.users.confirm.confirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
