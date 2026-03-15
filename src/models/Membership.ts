import mongoose, { Schema, type InferSchemaType } from "mongoose";

const MembershipSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", index: true },
    userId: { type: String, index: true },
    role: { type: String, enum: ["owner", "admin", "member"], default: "member" },
  },
  { timestamps: true }
);

MembershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

export type Membership = InferSchemaType<typeof MembershipSchema>;

export default mongoose.models.Membership ||
  mongoose.model("Membership", MembershipSchema);
