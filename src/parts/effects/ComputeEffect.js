class ComputeEffect extends Effect {

    constructor(name, engine, shader) {
        super(name, engine, shader);

        this.renderDescriptor = {}

        this.workgroupCount = [64];
    }

    compute(commandEncoder, engine, alterPass=null){
        this.onRender(engine);
        // if(this.name.includes("output") && !this.asbs){ console.log("descriptor", this.renderDescriptor); this.asbs = 1; }
        const passEncoder = commandEncoder.beginComputePass(this.renderDescriptor);
        // passEncoder.setStencilReference(1);
        this.computeWithPass(passEncoder, engine, alterPass, false);

        passEncoder.end();
    }

    setBindGroups(passEncoder){
        // This gets overridden to set whatever binding are needed for this effect!
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    computeWithPass(passEncoder, engine, alterPass=null, callOnRender=true){
        if(callOnRender){
            this.onRender(engine);
        }

        passEncoder.setPipeline(this._shader.pipeline);
        // if(globalBindGroup){
        //     passEncoder.setBindGroup(0, globalBindGroup);
        //     passEncoder.setBindGroup(1, this._bindGroup);
        // }else{
        //     passEncoder.setBindGroup(0, this._bindGroup);
        // }

        this.setBindGroups(passEncoder); 

        passEncoder.dispatchWorkgroups(...this.workgroupCount);
    }

    onRender(engine){
        
    }

    onResize(engine){
        this._build();
    }

    get bindGroup(){
        return this._bindGroup;
    }

    get shader(){
        return this._shader;
    }

    get name(){
        return this._name;
    }

}
