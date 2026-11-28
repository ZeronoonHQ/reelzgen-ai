import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false }
});

    const deleteUser = async () => {

    const { userID } = req.body;

    if (!userID) {
        return res.status(400).json({ error: "User ID is required" });
    }

    try {
        // 1️⃣ Delete user from "profiles" table
        const { error: profileError } = await supabaseAdmin.from("profiles").delete().eq("id", userID);
        if (profileError) {
            return res.status(500).json({ error: "Failed to delete profile", details: profileError });
        }

        // 2️⃣ Delete user from Supabase Auth
        const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userID);
        if (authError) {
            return res.status(500).json({ error: "Failed to delete auth user", details: authError });
        }

        return res.json({ success: true, message: "User deleted successfully" });

    } catch (error) {
        console.error("❌ Error deleting user:", error);
        return res.status(500).json({ error: "Internal Server Error", details: error.message });
    }

}


export default deleteUser;