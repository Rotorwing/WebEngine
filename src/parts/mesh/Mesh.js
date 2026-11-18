class Mesh extends TransformNode {
    constructor(name, engine, meshData, material){
        super(name);
        this._meshData = meshData;
        this._material = material;
        this.renderPriority = 0;

        this.uniformIndex = null;
        this.uniformLength = 0;

        this._bounds = null;
        this._updateBounds();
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
}