import mongoose, { Schema, type InferSchemaType } from "mongoose";

const WorkspaceSchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    ownerId: { type: String, required: true, index: true },
    avatarUrl: { type: String },
  },
  { timestamps: true }
);

export type Workspace = InferSchemaType<typeof WorkspaceSchema>;

export default mongoose.models.Workspace ||
  mongoose.model("Workspace", WorkspaceSchema);
