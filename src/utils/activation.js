export function getActivationDestination(profile) {
  if (profile?.role === "super_admin" && profile.business_id === null) {
    return "/admin";
  }
  if (profile?.role === "owner" && profile.business_id) {
    return "/dashboard";
  }
  return null;
}
