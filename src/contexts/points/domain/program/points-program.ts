/** One non-transferable reward program per issuing organization. */
export interface PointsProgram {
  organizationId: string
  name: string
  createdAt: number
  createdBy: string
}
