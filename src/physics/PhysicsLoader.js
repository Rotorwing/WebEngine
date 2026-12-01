class PhysicsLoader {
    static async loadHavok(compressedBin){
        if(!compressedBin){
            if(window.assets["Havok"]){
                compressedBin = window.assets["Havok"]
            }else{
                throw new Error("No Havok .wasm binary found")
            }
        }

        const decompressed = await decodeZlibBase91(compressedBin);

        return await HavokPhysics({ wasmBinary: decompressed });
    }
}