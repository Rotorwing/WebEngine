class EntityBase {

    static srcMeshes = [];
    static srcRootNode;
    static fileName;
    static rootName;

    /**
     * @param {WebEngine} engine 
     */
    constructor(engine, name, initPhysics=true) {
        /** @type {WebEngine} */
        this.engine = engine;
        this.name = name ?? "";
        /** @type {TransformNode} */
        this.root = this.constructor.generateInstance(engine);
        console.log("EntityBase constructor: root node created for", this.constructor.rootName, this.root);
        this.nodes = this.root?.getAllDescendants();
        this.nodes.push(this.root);

        /** @type {PhysicsBody} */
        this.physicsBody = null;
        this.physicsShape = null;

        if(initPhysics){
            this.initPhysics();
        }
    }
    initPhysics(){

    }

    get position() {
        return this.root.position;
    }
    set position(value) {
        this.root.position = value;
    }
    setPosition(vec_x, y, z){
        this.root.setPosition(vec_x, y, z);
    }
    setRotation(vec_x, y, z, w){
        this.root.setRotation(vec_x, y, z, w);
    }

    get rotation() {
        return this.root.rotation;
    }
    set rotation(value) {
        this.root.rotation = value;
    }

    get scale() {
        return this.root.scale;
    }
    set scale(value) {
        this.root.scale = value;
    }

    /**
     * @param {WebEngine} engine 
     */
    addToScene(engine){
        const _engine = engine ?? this.engine;
        for(const node of this.nodes){
            if(node instanceof Mesh){
                _engine.addMesh(node);
            }
        }
    }
    static async load(engine) {
        if(!this.srcMesh){
            console.log("LOADING ENTITY FROM", this.fileName);
            return GLBLoader.loadZLibAsync(window.assets[this.fileName], engine).then((nodes) => {
                for(let node of nodes){
                    if(node.name === this.rootName){
                        this.srcRootNode = node;
                    }
                    this.srcMeshes.push(node);
                }

                // If the root node wasn't found, create a new one and parent all nodes to it
                if(!this.srcRootNode){
                    console.warn("Root mesh not found for", this.rootName, "in", this.fileName);
                    this.srcRootNode = new TransformNode(this.rootName);
                    for(let node of nodes){
                        if(!node.parent){
                            node.parent = this.srcRootNode;
                        }
                    }
                }

                this.onLoad();
                console.log(this.rootName, "loaded successfully from", this.fileName);
            });
        }
        return Promise.resolve(this.srcMesh);
    }

    /**
     * Called every time a new instance of the entity is spawned
     * @param {EntityBase} instance 
     */
    static setupInstance(instance){
        // Override this method in subclasses to perform additional setup on the instance
    }

    static onLoad(){
        // Override this method in subclasses to perform additional setup after loading
    }

    static getInstance(){
        return this.srcMesh;
    }

    /**
     * @param {WebEngine} engine 
     * @param {glMatrix.ReadonlyVec3} position 
     * @param {glMatrix.ReadonlyQuat} rotation 
     * @param {glMatrix.ReadonlyVec3} scale 
     * @returns {TransformNode}
     */
    static generateInstance(engine, position, rotation, scale){
        if(!this.srcRootNode){
            console.warn("Instance not loaded yet for", this.rootName);
            return null;
        }
        const newRoot = this.srcRootNode.cloneDeep("_instance_" + Date.now());
        
        position && (newRoot.position = position);
        rotation && (newRoot.rotation = rotation);
        scale && (newRoot.scale = scale);

        this.setupInstance(newRoot);

        // engine.addMesh(newInstance);

        return newRoot;
    }
}