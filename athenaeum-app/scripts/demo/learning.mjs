const learning = {
  "code": "ML401",
  "lessons": [
    {
      "title": "Precision, recall and the confusion matrix",
      "concept": "Precision measures how many predicted positives were correct. Recall measures how many actual positives were found. Accuracy alone can hide poor performance when one class is rare. Choose the metric according to the cost of missed cases and false alarms.",
      "example": "A document classifier marks 40 resources as relevant. Of these, 30 are relevant. Another 20 relevant documents were missed. Precision is 30/40 = 0.75 and recall is 30/50 = 0.60.",
      "question": "How can a lower score threshold affect these metrics?",
      "answer": "The set of predicted positives expands or stays unchanged. Recall cannot fall on a fixed dataset. Precision may fall if many new predictions are false positives.",
      "exam": "A model has 24 true positives, 6 false positives and 16 false negatives. Compute precision and recall.",
      "solution": "Precision = 24/30 = 0.8. Recall = 24/40 = 0.6. True negatives are not needed for either calculation."
    },
    {
      "title": "Gradient descent for linear regression",
      "concept": "Gradient descent moves parameters in the direction opposite the gradient. For one example with prediction w times x and loss equal to half the squared error, the derivative with respect to w is (w times x minus y) times x.",
      "example": "Let x = 2, y = 6 and w = 1. The prediction is 2 and the derivative is -8. At learning rate 0.1 the new weight is 1.8. Its prediction is 3.6 and the loss drops from 8 to 2.88.",
      "question": "Why did the weight increase despite subtracting the gradient?",
      "answer": "The gradient was negative, so subtracting a positive multiple of it increased the parameter.",
      "exam": "Use x = 3, y = 3, w = 2 and learning rate 0.05. Compute one update for half the squared error.",
      "solution": "The prediction is 6 and the gradient is (6 - 3) times 3 = 9. The new weight is 2 - 0.45 = 1.55."
    },
    {
      "title": "Cross-validation and data leakage",
      "concept": "In k-fold cross-validation, each fold serves once as validation while the remaining folds train the model. Fit preprocessing on the training partition of each split. A final held-out test set should remain unseen until model selection is complete.",
      "example": "A dataset has 1000 examples. Reserve 200 for testing. Split the remaining 800 into five equal folds. Each trial trains on 640 and validates on 160. Estimate the mean and variation of the five scores.",
      "question": "Why can standardizing the entire dataset before splitting bias validation?",
      "answer": "The training transformation incorporates information about the validation distribution. Estimate the mean and scale within each training fold.",
      "exam": "There are 600 observations from 100 students. How should you estimate performance on unseen students?",
      "solution": "Assign every observation from the same student to the same fold. Grouped splits prevent the model from learning a student's pattern in one fold and recognizing it in another."
    },
    {
      "title": "Decision trees and Gini impurity",
      "concept": "Gini impurity equals one minus the sum of squared class proportions. It is zero for a pure node. To compare candidate splits, weight each child's impurity by its share of the parent observations.",
      "example": "A node has four positives and four negatives. Its impurity is 0.5. Splitting into four positives on one side and four negatives on the other yields zero weighted impurity. The reduction is 0.5.",
      "question": "What is the impurity of a child with three positives and one negative?",
      "answer": "One minus the sum of 0.75 squared and 0.25 squared gives 0.375.",
      "exam": "A parent has five positives and five negatives. A split creates children with counts (4,1) and (1,4). Compute the weighted impurity and reduction.",
      "solution": "Each child has impurity 1 - 0.64 - 0.04 = 0.32. Equal weights give 0.32 overall, reducing impurity by 0.18."
    }
  ]
};

export default learning;
