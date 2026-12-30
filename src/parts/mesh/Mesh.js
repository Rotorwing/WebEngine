class Mesh extends TransformNode {
    /**
     * 
     * @param {String} name 
     * @param {WebEngine} engine 
     * @param {MeshData} meshData 
     * @param {Material} material 
     */
    constructor(name, engine, meshData, material){
        super(name);
        /** @type {MeshData} */
        this._meshData = meshData;
        /** @type {Material} */
        this._material = material;
        this.renderPriority = 0;

        this.uniformIndex = null;

        this._bounds = null;
        this._updateBounds();


        /** @type {MeshData} */
        this._wireframeMeshData = null;
    }

    _updateBounds(){
        if(this._meshData && this._meshData.bounds){
            this._bounds = this._meshData.bounds.clone();
            this._bounds.parent = this;
        }
    }
    get bounds(){
        return this._bounds;
    }

    get meshData(){
        return this._meshData;
    }
    get material(){
        return this._material;
    }
    set meshData(value){
        this._meshData = value;
        this._updateBounds();
    }
    set material(value){
        this._material = value;
    }

    get uniformLength(){
        return this.getUniformBuffer().length
    }

    getUniformBuffer(){
        const world = this.getWorldMatrix();
        const worldNormal = glMatrix.mat4.create();
        glMatrix.mat4.invert(worldNormal, world);
        glMatrix.mat4.transpose(worldNormal, worldNormal);
        return [...this.getWorldMatrix(),
                ...worldNormal.subarray(0, 12),
                this.material ? this.material.uniformIndex/4:0, 0,0,0]
    }

    _makeShallowDuplicate(name){
        const newMesh = new Mesh(name, this._engine, this._meshData, this._material);
        this.copyTransform(this, newMesh);
        newMesh._bounds.parent = newMesh;
        return newMesh;
    }

    getWireframeMeshData(){
        if(!this._meshData) return null;
        if(this._wireframeMeshData) return this._wireframeMeshData;

        this._wireframeMeshData = new MeshData(this.meshData.name+"_wireframe");
        this._wireframeMeshData._positions = this._meshData.positions;
        this._wireframeMeshData._normals = this._meshData.normals;
        this._wireframeMeshData._uvs = this._meshData.uvs;
        this._wireframeMeshData._indices = [];
        for(let i = 0; i < this._meshData.indices.length;i+=3){
            this._wireframeMeshData._indices.push(
                this._meshData.indices[i],
                this._meshData.indices[i+1],
                this._meshData.indices[i+1],
                this._meshData.indices[i+2],
                this._meshData.indices[i+2],
                this._meshData.indices[i],
            )
        }
    }

}